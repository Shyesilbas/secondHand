package com.serhat.secondhand.user.application;

import com.serhat.secondhand.core.config.AppConfigProperties;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.ewallet.application.EWalletService;
import com.serhat.secondhand.ewallet.dto.BalanceCheckDto;
import com.serhat.secondhand.user.application.port.MembershipPaymentPort;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.MembershipPlan;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import com.serhat.secondhand.user.dto.MembershipQuoteDto;
import com.serhat.secondhand.user.dto.MembershipStatusDto;
import com.serhat.secondhand.user.dto.MembershipUpgradeRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Objects;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class MembershipService {

    private final UserRepository userRepository;
    private final MembershipPaymentPort membershipPaymentPort;
    private final AppConfigProperties appConfigProperties;
    private final EWalletService eWalletService;

    public MembershipStatusDto getStatus(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Kullanıcı bulunamadı", HttpStatus.NOT_FOUND, "USER_NOT_FOUND"));
        return MembershipStatusDto.from(user);
    }

    @Transactional(readOnly = true)
    public MembershipQuoteDto getUpgradeQuote(Long userId) {
        BigDecimal premiumPrice = appConfigProperties.getMembership().getPremiumPrice();
        BalanceCheckDto balance = eWalletService.checkBalance(userId, premiumPrice);
        return new MembershipQuoteDto(
                premiumPrice,
                appConfigProperties.getMembership().getPremiumDurationDays(),
                balance.sufficientBalance(),
                balance.balanceAfterPayment(),
                balance.shortfall());
    }

    public MembershipStatusDto upgradeToPremium(Long userId, MembershipUpgradeRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Kullanıcı bulunamadı", HttpStatus.NOT_FOUND, "USER_NOT_FOUND"));

        if (user.isPremium()) {
            throw new BusinessException("Zaten Premium üyesin.", HttpStatus.BAD_REQUEST, "ALREADY_PREMIUM");
        }

        BigDecimal premiumPrice = appConfigProperties.getMembership().getPremiumPrice();
        int premiumDurationDays = appConfigProperties.getMembership().getPremiumDurationDays();

        String idempotencyKey = (request.idempotencyKey() != null && !request.idempotencyKey().isBlank())
                ? request.idempotencyKey()
                : "membership-upgrade-" + userId + "-" + Objects.hash(request.verificationCode(), request.acceptedAgreementIds());
        // One payment buys one period: an old key must not start another one for free.
        if (membershipPaymentPort.hasCompletedPayment(userId, idempotencyKey)) {
            throw new BusinessException(
                    "Idempotency key conflict: same key used with different payment parameters",
                    HttpStatus.CONFLICT,
                    "IDEMPOTENCY_KEY_CONFLICT");
        }

        var paymentResult = membershipPaymentPort.executeUpgradePayment(new MembershipPaymentPort.UpgradePaymentCommand(
                userId,
                premiumPrice,
                "EWALLET",
                idempotencyKey,
                request.agreementsAccepted(),
                request.acceptedAgreementIds(),
                request.verificationCode()
        ));
        if (paymentResult.isError()) {
            throw new BusinessException(paymentResult.getMessage(), HttpStatus.BAD_REQUEST, paymentResult.getErrorCode());
        }

        user.setPlan(MembershipPlan.PREMIUM);
        user.setExpirationDate(LocalDateTime.now().plusDays(premiumDurationDays));
        user.setPurchaseDate(LocalDateTime.now());
        user.setPrice(premiumPrice);
        user.setAutoRenew(true);
        userRepository.save(user);

        return MembershipStatusDto.from(user);
    }

    public MembershipStatusDto cancelSubscription(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Kullanıcı bulunamadı", HttpStatus.NOT_FOUND, "USER_NOT_FOUND"));

        if (!user.isPremium()) {
            throw new BusinessException("Aktif bir aboneliğin yok.", HttpStatus.BAD_REQUEST, "NO_ACTIVE_SUBSCRIPTION");
        }

        user.setAutoRenew(false);
        userRepository.save(user);

        return MembershipStatusDto.from(user);
    }

    public MembershipStatusDto toggleAutoRenew(Long userId, boolean autoRenew) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException("Kullanıcı bulunamadı", HttpStatus.NOT_FOUND, "USER_NOT_FOUND"));

        if (!user.isPremium()) {
            throw new BusinessException("Aktif bir aboneliğin yok.", HttpStatus.BAD_REQUEST, "NO_ACTIVE_SUBSCRIPTION");
        }

        user.setAutoRenew(autoRenew);
        userRepository.save(user);

        return MembershipStatusDto.from(user);
    }

    @Transactional
    public boolean renewPremiumMembership(User user) {
        if (!user.isAutoRenew()) {
            return false;
        }

        BigDecimal premiumPrice = appConfigProperties.getMembership().getPremiumPrice();
        int premiumDurationDays = appConfigProperties.getMembership().getPremiumDurationDays();

        String idempotencyKey = "membership-autorenew-" + user.getId() + "-" + LocalDate.now();
        var paymentResult = membershipPaymentPort.executeRenewalPayment(
                new MembershipPaymentPort.RenewalPaymentCommand(user.getId(), premiumPrice, idempotencyKey));
        if (paymentResult.isSuccess()) {
            user.setPlan(MembershipPlan.PREMIUM);
            user.setExpirationDate(user.getExpirationDate() != null ? user.getExpirationDate().plusDays(premiumDurationDays) : LocalDateTime.now().plusDays(premiumDurationDays));
            user.setPurchaseDate(LocalDateTime.now());
            user.setPrice(premiumPrice);
            user.setAutoRenew(true);
            userRepository.save(user);
            log.info("Kullanıcı {} Premium üyeliği otomatik yenilendi.", user.getId());
            return true;
        } else {
            user.setPlan(MembershipPlan.FREE);
            user.setAutoRenew(false);
            userRepository.save(user);
            log.warn("Kullanıcı {} Premium üyeliği otomatik yenileme ödemesi başarısız oldu, FREE'ye düşürüldü. Hata: {}", user.getId(), paymentResult.getMessage());
            return false;
        }
    }
}
