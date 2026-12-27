package com.serhat.secondhand.cloudinary.application;

import com.cloudinary.Cloudinary;
import com.serhat.secondhand.cloudinary.util.CloudinaryErrorCodes;
import com.serhat.secondhand.core.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class CloudinaryService {

    private static final long MAX_SIZE_BYTES = 10L * 1024 * 1024;

    private final Cloudinary cloudinary;

    public String uploadImage(MultipartFile file) {
        log.info("Starting image upload, file size: {} bytes", file.getSize());
        validate(file);
        try {
            Map<String, Object> uploadParams = Map.of(
                    "folder", "secondhand-listings",
                    "resource_type", "image",
                    "quality", "auto",
                    "fetch_format", "auto",
                    "width", 800,
                    "height", 600,
                    "crop", "limit"
            );

            @SuppressWarnings("unchecked")
            Map<String, Object> uploadResult = cloudinary.uploader().upload(file.getBytes(), uploadParams);
            String imageUrl = (String) uploadResult.get("secure_url");
            
            log.info("Image uploaded successfully to Cloudinary: {}", imageUrl);
            return imageUrl;

        } catch (IOException e) {
            log.error("IO error uploading image to Cloudinary: {}", e.getMessage(), e);
            throw new BusinessException(CloudinaryErrorCodes.IMAGE_UPLOAD_FAILED);
        } catch (Exception e) {
            log.error("Unexpected error during image upload to Cloudinary: {}", e.getMessage(), e);
            throw new BusinessException(CloudinaryErrorCodes.IMAGE_UPLOAD_UNEXPECTED_ERROR);
        }
    }

    private void validate(MultipartFile file) {
        if (file.isEmpty()) {
            throw new BusinessException(CloudinaryErrorCodes.IMAGE_EMPTY);
        }
        if (!isValidImageFile(file)) {
            throw new BusinessException(CloudinaryErrorCodes.IMAGE_TYPE_NOT_ALLOWED);
        }
        if (file.getSize() > MAX_SIZE_BYTES) {
            throw new BusinessException(CloudinaryErrorCodes.IMAGE_TOO_LARGE);
        }
    }

    private boolean isValidImageFile(MultipartFile file) {
        String contentType = file.getContentType();
        String originalFilename = file.getOriginalFilename();
        
        if (contentType == null || originalFilename == null) {
            return false;
        }

        boolean validContentType = contentType.equals("image/jpeg") ||
                contentType.equals("image/jpg") ||
                contentType.equals("image/png") ||
                contentType.equals("image/gif") ||
                contentType.equals("image/webp");

        String extension = originalFilename.substring(originalFilename.lastIndexOf(".") + 1).toLowerCase();
        boolean validExtension = extension.equals("jpg") ||
                extension.equals("jpeg") ||
                extension.equals("png") ||
                extension.equals("gif") ||
                extension.equals("webp");

        return validContentType && validExtension;
    }
}
